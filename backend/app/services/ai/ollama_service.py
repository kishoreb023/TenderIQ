"""
Ollama service — wraps the local Ollama HTTP API with timeout handling,
health checks, and retry logic so the FastAPI backend never crashes.
"""
import logging
import time
import requests

logger = logging.getLogger(__name__)

OLLAMA_BASE_URL = "http://localhost:11434"
OLLAMA_GENERATE_URL = f"{OLLAMA_BASE_URL}/api/generate"
OLLAMA_MODEL = "qwen2.5:7b"

_CONNECT_TIMEOUT = 10   # seconds to wait for initial connection
_READ_TIMEOUT = 600     # seconds to wait for model to finish generating
_MAX_RETRIES = 2
_RETRY_DELAY = 3        # seconds between retries


def check_ollama_status() -> dict:
    """
    Probe the Ollama server and return a status dict.

    Returns:
        {"ok": True, "message": "Ollama is running with model qwen2.5:7b"}
        or
        {"ok": False, "message": "<error description>"}
    """
    try:
        resp = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=_CONNECT_TIMEOUT)
        if resp.status_code == 200:
            models = [m.get("name", "") for m in resp.json().get("models", [])]
            if any(OLLAMA_MODEL in m for m in models):
                return {"ok": True, "message": f"Ollama is running. Model '{OLLAMA_MODEL}' is available."}
            return {
                "ok": False,
                "message": f"Ollama is running but model '{OLLAMA_MODEL}' was not found. "
                           f"Available: {', '.join(models) or 'none'}. "
                           f"Run: ollama pull {OLLAMA_MODEL}",
            }
        return {"ok": False, "message": f"Ollama returned HTTP {resp.status_code}"}
    except requests.ConnectionError:
        return {"ok": False, "message": "Cannot connect to Ollama at localhost:11434. Is Ollama running?"}
    except requests.Timeout:
        return {"ok": False, "message": "Ollama health check timed out."}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "message": f"Ollama status check failed: {exc}"}


def generate_response(prompt: str, model: str = OLLAMA_MODEL, format_json: bool = True) -> str:
    """
    Send a prompt to Ollama and return the generated text.

    Retries up to _MAX_RETRIES times on transient connection errors.
    Raises a descriptive RuntimeError if all attempts fail.
    """
    last_error: Exception | None = None

    payload = {"model": model, "prompt": prompt, "stream": False}
    if format_json:
        payload["format"] = "json"

    for attempt in range(1, _MAX_RETRIES + 2):  # +2 so the first pass is attempt 1
        try:
            logger.debug("Ollama generate attempt %d/%d", attempt, _MAX_RETRIES + 1)
            response = requests.post(
                OLLAMA_GENERATE_URL,
                json=payload,
                timeout=(_CONNECT_TIMEOUT, _READ_TIMEOUT),
            )
            response.raise_for_status()
            data = response.json()
            return data["response"]

        except requests.ConnectionError as exc:
            last_error = exc
            logger.warning("Ollama connection error (attempt %d): %s", attempt, exc)
            if attempt <= _MAX_RETRIES:
                time.sleep(_RETRY_DELAY)
                continue
        except requests.Timeout as exc:
            last_error = exc
            logger.error("Ollama request timed out after %ds", _READ_TIMEOUT)
            break  # Timeout is not worth retrying
        except requests.HTTPError as exc:
            last_error = exc
            logger.error("Ollama HTTP error: %s — %s", exc.response.status_code, exc.response.text)
            break
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            logger.error("Unexpected Ollama error: %s", exc)
            break

    raise RuntimeError(
        f"Ollama request failed after {_MAX_RETRIES + 1} attempt(s): {last_error}"
    )