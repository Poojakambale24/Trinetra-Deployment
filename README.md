# Trinetra frontend v1 · local model inference

## Windows setup

1. Install 64-bit Python 3.12 with the Python launcher.
2. Extract the entire ZIP. Run `setup.bat` once. Internet access is needed to install Python packages.
3. Run `start.bat`. The browser opens automatically once the models are ready.
4. Open http://127.0.0.1:5500/dashboard.html#replay in your browser. Keep the terminal open.

Opening dashboard.html directly displays the recorded dashboard. For CSV inference, always use the browser opened by start.bat or the local URL above.

## CSV

Choose raw values or already standardised values. The CSV must contain channel_14, channel_21 and channel_29 columns in chronological order, with 90 seconds between readings. Headerless files must contain exactly those three columns in that order. The application assumes this cadence and does not verify timestamps. Use 20–10,000 rows.

Raw values use the saved training scaler. The server scores overlapping 20-reading windows using the saved PatchAD, DTAAD and Isolation Forest checkpoints, the frozen project policies and the statistical reference. PatchAD's primary policy combines PatchAD and statistical shift ranks. DTAAD's primary policy uses an adaptive threshold. The XGBoost classifier supplies pattern scores and can abstain below its frozen threshold. These scores are uncalibrated.

## Reading the monitor

Each detector card shows its own score divided by its threshold. Red means that detector raised an alert. XGBoost supplies the separate pattern name. Its top score is an uncalibrated classifier output and naming requires 0.95. The circle displays the name and score. Below 0.95 it explicitly labels the name as a candidate.

Pause on named alert is enabled by default. Playback continues through unconfirmed windows and pauses on the first named alert in a contiguous run. If no window receives a named prediction, playback continues and the event remains unconfirmed. Click Pause on named alert to disable automatic pausing. Selecting a new scenario or target channel resets the previous playback view.

The scenario label is the injected ground truth. The prediction comes from the classifier and may differ or remain unconfirmed. The lower card reports the event result for the selected detector. Uploaded files have unknown ground truth unless a dashboard simulation supplies it.

Archived event #493 first alerts on PatchAD with Manipulation as the top candidate at 0.448. Six windows later the recorded score is 0.989 and the type is named Manipulation. No model scores or thresholds were changed.

Run `node tools/audit-archive.mjs` to reproduce the bundled archive consistency audit. It checks serialized outputs and does not rerun inference on unseen data.

After choosing a CSV, click Show CSV Results. The dashboard selects a detector with alerts if necessary and pauses at the first named window in the first alert run when available. Otherwise playback continues from the first alert or start of the file. Jump to next alert moves to the next alert run. Current Window describes the displayed window.

Select a detector card to change the verdict and score graph. Uploaded data is scored locally first, then played through the same dashboard. Simulate an attack to modify a playback copy and rerun the models. Restore returns to the original upload. The CSV report includes each window's scores, thresholds and alerts.

## Verification and limitations

The models run on CPU. CPU scores can differ numerically from the original GPU evaluation. A comparison of 2,048 archived windows found no alert disagreements for the three primary policies in that sample. This does not establish equivalence on all inputs. The server checks the supplied checkpoint, classifier and frozen-reference hashes at startup.

This is a local research prototype. There is no satellite connection or production authentication. The server binds to 127.0.0.1 and does not save uploads. Use only the supplied trusted model files. A failed server connection produces an error rather than substituting approximate predictions.

## Linux / macOS

Create a Python 3.12 virtual environment, install `torch==2.6.0` using the appropriate CPU wheel for your platform, then install `requirements.txt`. Run `python server.py` and open the same URL. The default port is 5500. Set TRINETRA_PORT before starting to change it.

## Project layout

- `demo/` contains the interactive monitor and CSV controls.
- `server.py` loads the models and serves the dashboard locally.
- `model-runtime/` contains the original scoring definitions and the selected checkpoints, reference data and frozen policies.
- `src/` contains the React dashboard shell. The prebuilt shell is in `build/`.

## Optional synthetic demo

Upload `demo/trinetra_demo_3000.csv` with “Values already standardised”. It contains a synthetic manipulation on channel 14 at rows 801–860 and a replay of the earlier manipulated segment at rows 1701–1760, using 1-based data rows. The detector may miss these or flag other windows. The replay copies rows 801–860 across all three channels. Its pattern may be classified as manipulation or uncertain. These are synthetic examples, and the upload UI does not infer ground-truth labels from the file.
"# Trinetra-Deployment" 
