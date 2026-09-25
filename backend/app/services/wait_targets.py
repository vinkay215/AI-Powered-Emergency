"""Maximum wait-time targets per ESI level for the ED queue.

Mirrors `frontend/src/lib/queue-targets.ts` so the frontend can switch from
its hardcoded table to this endpoint without changing behaviour.
"""

from typing import Literal

ESI_WAIT_TARGET_MINUTES: dict[int, int] = {
    1: 0,  # straight to resus, never queues (project spec)
    2: 15,
    3: 60,
    4: 120,
    5: 240,
}

WaitStatus = Literal["immediate", "on_track", "at_risk", "breached"]

# Reaching 80% of the target counts as "about to breach" (at_risk).
AT_RISK_RATIO = 0.8


def evaluate_wait(esi: int, wait_minutes: float) -> dict:
    """Evaluate a queue wait against the ESI target.

    Returns the same shape as the frontend `WaitEvaluation` type:
    targetMinutes / status / remainingMinutes / overByMinutes.
    """
    target_minutes = ESI_WAIT_TARGET_MINUTES[esi]

    if esi == 1:
        return {
            "targetMinutes": target_minutes,
            "status": "immediate",
            "remainingMinutes": 0,
            "overByMinutes": 0,
        }

    remaining = target_minutes - wait_minutes
    if remaining <= 0:
        return {
            "targetMinutes": target_minutes,
            "status": "breached",
            "remainingMinutes": 0,
            "overByMinutes": round(-remaining),
        }
    if wait_minutes >= target_minutes * AT_RISK_RATIO:
        return {
            "targetMinutes": target_minutes,
            "status": "at_risk",
            "remainingMinutes": round(remaining),
            "overByMinutes": 0,
        }
    return {
        "targetMinutes": target_minutes,
        "status": "on_track",
        "remainingMinutes": round(remaining),
        "overByMinutes": 0,
    }


def wait_targets_table() -> dict:
    """Full wait-target table plus the at-risk threshold for API clients."""
    return {
        "at_risk_ratio": AT_RISK_RATIO,
        "targets": [
            {"esi": esi, "target_minutes": minutes}
            for esi, minutes in ESI_WAIT_TARGET_MINUTES.items()
        ],
    }
