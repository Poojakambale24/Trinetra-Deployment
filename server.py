"""Local Trinetra inference server. Run from the extracted project directory."""
import os
os.environ.setdefault("OMP_NUM_THREADS", "2")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import ast
import hashlib
import importlib.util
import json
import threading
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
RUNTIME = ROOT / "model-runtime"
PORT = int(os.environ.get("PORT", os.environ.get("TRINETRA_PORT", "5500")))
MAX_ROWS = 10000
IDS = ["PatchAD_fixed_primary", "DTAAD_adaptive_primary",
       "Statistical_fixed_reference", "IF_primary_budget_reference"]


def sha(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, RUNTIME / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def check_hash(path, expected):
    if sha(path) == expected:
        return
    # Some original JSON reference hashes were recorded on Windows with CRLF.
    # Accept only an exact SHA-256 match after converting line endings.
    if path.suffix.lower() == ".json":
        data = path.read_bytes().replace(b"\r\n", b"\n")
        crlf_data = data.replace(b"\n", b"\r\n")
        if hashlib.sha256(crlf_data).hexdigest() == expected:
            return
    raise ValueError("File checksum mismatch: " + str(path.relative_to(RUNTIME)))


class Models:
    def __init__(self):
        import numpy as np
        import pandas as pd
        import torch
        import xgboost as xgb

        self.np, self.pd = np, pd
        torch.set_num_threads(min(4, torch.get_num_threads()))
        scorer = load_module("trinetra_scorer", "16B_independent_test_evaluation.py")
        scorer.DEVICE = torch.device("cpu")
        plan = read(RUNTIME / "results/phase16b/20261219_073155_611904/frozen_test_policy_config.json")
        if plan["status"] != "FROZEN_BEFORE_TEST":
            raise ValueError("Unexpected detector policy")
        recovery = read(RUNTIME / "results/phase15b_recovery/20261215_062914_307429/summary.json")
        for path, digest in recovery["targeted_replay"]["current_checkpoint_sha256"].items():
            check_hash(RUNTIME / path, digest)
        for path, digest in plan["score_reference_sha256"].items():
            check_hash(RUNTIME / path, digest)
        helper = scorer.load_helper()
        forest, extract, _, forest_path = helper.load_if()
        summary = read(RUNTIME / "results/phase16a/20261215_063559_970976/summary.json")
        check_hash(forest_path, summary["if_checkpoint_sha256"])
        self.dl_score = scorer.load_scoring_models()
        self.if_score = lambda x: helper.if_scores(forest, extract, x)
        self.apply_policy = scorer.apply_policy
        self.configs = [next(c for c in plan["configs"] if c["config_id"] == key) for key in IDS]
        self.cal = pd.read_csv(RUNTIME / "results/phase16b/20261219_073155_611904/frozen_calibration_reference.csv")
        cfg = read(RUNTIME / "results/phase9a1/config.json")
        if cfg["channels"] != ["channel_14", "channel_21", "channel_29"] or cfg["sequence_length"] != 20 or cfg["grid_seconds"] != 90:
            raise ValueError("Unexpected training input configuration")
        self.mean = np.asarray(cfg["scaler_mean"], dtype=float)
        self.scale = np.asarray(cfg["scaler_scale"], dtype=float)
        if self.mean.shape != (3,) or self.scale.shape != (3,) or not np.all(self.scale > 0):
            raise ValueError("Invalid scaler")
        lock = read(RUNTIME / "results/phase16g/20261219_081228_242838/frozen_integration_config.json")
        source = RUNTIME / "12A_classification_decision_layer.py"
        check_hash(source, lock["source_sha256"])
        check_hash(RUNTIME / "results/phase12a/best_classifier.json", lock["classifier_sha256"])
        check_hash(RUNTIME / "results/phase12a/feature_names.json", lock["feature_names_sha256"])
        check_hash(RUNTIME / "results/phase12a/classification_summary.json", lock["classification_summary_sha256"])
        check_hash(RUNTIME / "results/phase16b/20261219_073155_611904/frozen_test_policy_config.json", lock["detector_plan_sha256"])
        nodes = [n for n in ast.parse(source.read_text(encoding="utf-8-sig")).body
                 if isinstance(n, ast.FunctionDef) and n.name == "extract_features"]
        if len(nodes) != 1 or nodes[0].decorator_list:
            raise ValueError("Invalid classifier feature definition")
        scope = {"np": np}
        exec(compile(ast.Module(body=nodes, type_ignores=[]), str(source), "exec"), scope)
        self.features = scope["extract_features"]
        self.names = read(RUNTIME / "results/phase12a/feature_names.json")
        self.classifier = xgb.XGBClassifier(n_jobs=2, device="cpu")
        self.classifier.load_model(RUNTIME / "results/phase12a/best_classifier.json")
        if not np.array_equal(self.classifier.classes_, [0, 1, 2]):
            raise ValueError("Unexpected classifier classes")
        self.confidence = float(lock["confidence_threshold"])
        self.lock = threading.Lock()

    def analyze(self, values, units):
        np, pd = self.np, self.pd
        x = np.asarray(values, dtype=np.float64)
        if x.ndim != 2 or x.shape[1] != 3 or not 20 <= len(x) <= MAX_ROWS:
            raise ValueError("Provide 20–10,000 rows and three channels.")
        if not np.isfinite(x).all() or np.max(np.abs(x)) > 1e12:
            raise ValueError("Channel values must be finite and within range.")
        if units == "raw":
            x = (x - self.mean) / self.scale
        elif units != "standardized":
            raise ValueError("Unknown data format.")
        windows = np.ascontiguousarray(np.lib.stride_tricks.sliding_window_view(x, 20, axis=0).transpose(0, 2, 1), dtype=np.float32)
        with self.lock:
            dl = np.concatenate([self.dl_score(windows[i:i+128]) for i in range(0, len(windows), 128)])
            forest = self.if_score(windows)
            frame = pd.DataFrame(dl, columns=["DTAAD", "PatchAD", "stat_shift", "stat_level"])
            frame["IsolationForest"] = forest
            frame["kind"], frame["event"] = "upload", "upload"
            frame["end_ns"] = np.arange(19, len(x), dtype=np.int64) * 90_000_000_000
            policies = [self.apply_policy(frame, self.cal, c)[:3] for c in self.configs]
            probs = []
            for i in range(0, len(windows), 1024):
                features, names = self.features(windows[i:i+1024])
                if names != self.names:
                    raise ValueError("Classifier feature order changed.")
                probs.append(self.classifier.predict_proba(features))
            probs = np.concatenate(probs)
        scores = np.column_stack([p[0] for p in policies])
        flags = np.column_stack([p[1] for p in policies])
        thresholds = np.column_stack([p[2] for p in policies])
        if not np.isfinite(scores).all() or not np.isfinite(thresholds).all() or not np.isfinite(probs).all():
            raise ValueError("Model returned non-finite results.")
        types = np.where(probs.max(axis=1) >= self.confidence, probs.argmax(axis=1) + 1, 4)
        return {"values": x.tolist(), "scores": scores.tolist(), "thresholds": thresholds.tolist(),
                "alerts": flags.tolist(), "probabilities": probs.tolist(), "types": types.tolist(),
                "confidenceThreshold": self.confidence, "policies": IDS, "source": "local-model-inference"}


class Handler(SimpleHTTPRequestHandler):
    models = None

    def allowed_host(self):
        hosts = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
        render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
        if render_host:
            hosts.add(render_host)
        return self.headers.get("Host", "") in hosts

    def reply(self, status, payload):
        data = json.dumps(payload, allow_nan=False, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def copyfile(self, source, outputfile):
        try:
            return super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Browser navigated away while loading a static asset.

    def do_GET(self):
        if not self.allowed_host():
            return self.send_error(403)
        path = unquote(urlsplit(self.path).path)
        if path == "/api/health":
            return self.reply(200, {"ready": self.models is not None})
        parts = [p for p in path.split("/") if p]
        allowed = {"assets", "build", "data", "demo", "src"}
        root_files = {"index.html", "dashboard.html", "home.css", "home.js", "brand.css"}
        if parts and (parts[0] not in allowed | root_files or ".." in parts):
            return self.send_error(404)
        return super().do_GET()

    def do_POST(self):
        if not self.allowed_host() or self.path != "/api/analyze":
            return self.reply(403, {"error": "Local access only."})
        origin = self.headers.get("Origin")
        allowed_origins = {
            f"http://127.0.0.1:{PORT}",
            f"http://localhost:{PORT}",
        }
        render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
        if render_host:
            allowed_origins.add(f"https://{render_host}")
        if origin and origin not in allowed_origins:
            return self.reply(403, {"error": "Invalid origin."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 3_000_000:
                return self.reply(413, {"error": "Request too large."})
            body = json.loads(self.rfile.read(size))
            result = self.models.analyze(body["values"], body.get("units", "standardized"))
            return self.reply(200, result)
        except (ValueError, KeyError, TypeError, OverflowError) as exc:
            return self.reply(400, {"error": str(exc)})
        except Exception:
            import traceback
            traceback.print_exc()
            return self.reply(500, {"error": "Model inference failed. Check the server terminal."})

    def log_message(self, format, *args):
        print("%s - %s" % (self.address_string(), format % args), flush=True)


def main():
    print("Loading trained Trinetra models on CPU...", flush=True)
    Handler.models = Models()
    bind_host = "0.0.0.0" if os.environ.get("RENDER") else "127.0.0.1"
    with ThreadingHTTPServer((bind_host, PORT), partial(Handler, directory=str(ROOT))) as server:
        url = (os.environ.get("RENDER_EXTERNAL_URL", f"http://127.0.0.1:{PORT}")
               + "/dashboard.html#replay")
        print(f"Ready at {url}", flush=True)
        if "--open" in sys.argv:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        server.serve_forever()


if __name__ == "__main__":
    main()
