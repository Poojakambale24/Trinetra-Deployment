"""Run with the setup environment: python -m unittest discover -s tests -p 'test_*.py'."""
import unittest
import numpy as np
from server import Models


class LocalModelsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.models = Models()

    def test_outputs_and_scaler(self):
        raw = np.tile(self.models.mean, (24, 1))
        result = self.models.analyze(raw, "raw")
        self.assertEqual(len(result["scores"]), 5)
        self.assertEqual(len(result["scores"][0]), 4)
        np.testing.assert_allclose(result["values"], np.zeros((24, 3)), atol=1e-12)
        np.testing.assert_allclose(np.sum(result["probabilities"], axis=1), 1, atol=1e-5)
        self.assertTrue(np.all(np.isfinite(result["scores"])))

    def test_bad_input(self):
        with self.assertRaises(ValueError):
            self.models.analyze([[0, 0, 0]] * 19, "standardized")
        with self.assertRaises(ValueError):
            self.models.analyze([[float("nan"), 0, 0]] * 20, "standardized")

    def test_alerts_use_frozen_policies(self):
        x = np.random.default_rng(42).normal(size=(40, 3)) * 0.1
        result = self.models.analyze(x, "standardized")
        self.assertEqual(len(result["alerts"]), 21)
        scores = np.asarray(result["scores"])
        thresholds = np.asarray(result["thresholds"])
        np.testing.assert_array_equal(scores > thresholds, result["alerts"])


if __name__ == "__main__":
    unittest.main()
