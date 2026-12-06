"""Compatibilité de la signature avec l'app web (mêmes vecteurs que
apps/web/tests/webhook-signature.test.ts). Exécution : python -m pytest tests/ (sans GPU)."""

from app.signature import sign

T = 1_800_000_000
GLB = bytes([0x67, 0x6C, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0])


def test_json_event_signature():
    assert sign("whsec-vector", b'{"jobId":"x"}', T) == (
        f"t={T},v1=12e9ba0ca53c53f7e4c30895e956f1065b85567819d903c51a69615cd45f2a7c"
    )


def test_result_signature_is_bound_to_job_and_attempt():
    assert sign("whsec-vector", GLB, T, context="job-1.2") == (
        f"t={T},v1=a59d97f748ed7c7e6faf1b9ba855d4a6ca99bff9ea9ce12f777b867eba378e2d"
    )
    assert sign("whsec-vector", GLB, T, context="job-1.3") != sign(
        "whsec-vector", GLB, T, context="job-1.2"
    )
