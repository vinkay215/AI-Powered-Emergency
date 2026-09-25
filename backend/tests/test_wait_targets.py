"""Unit tests for per-ESI queue wait targets."""

from app.services.wait_targets import (
    ESI_WAIT_TARGET_MINUTES,
    evaluate_wait,
    wait_targets_table,
)


class TestEvaluateWait:
    def test_esi_1_is_always_immediate(self):
        assert evaluate_wait(1, 0)["status"] == "immediate"
        assert evaluate_wait(1, 500)["status"] == "immediate"

    def test_on_track_below_at_risk_ratio(self):
        result = evaluate_wait(3, 30)
        assert result["status"] == "on_track"
        assert result["targetMinutes"] == 60
        assert result["remainingMinutes"] == 30
        assert result["overByMinutes"] == 0

    def test_at_risk_from_80_percent(self):
        assert evaluate_wait(3, 48)["status"] == "at_risk"
        assert evaluate_wait(2, 12)["status"] == "at_risk"
        assert evaluate_wait(2, 11)["status"] == "on_track"

    def test_breached_at_and_after_target(self):
        result = evaluate_wait(2, 15)
        assert result["status"] == "breached"
        assert result["overByMinutes"] == 0

        result = evaluate_wait(2, 90)
        assert result["status"] == "breached"
        assert result["overByMinutes"] == 75
        assert result["remainingMinutes"] == 0

    def test_esi_5_target(self):
        result = evaluate_wait(5, 190)
        assert result["status"] == "on_track"
        assert result["remainingMinutes"] == 50


class TestWaitTargetsTable:
    def test_table_matches_frontend_targets(self):
        table = wait_targets_table()
        assert table["at_risk_ratio"] == 0.8
        by_esi = {item["esi"]: item["target_minutes"] for item in table["targets"]}
        assert by_esi == ESI_WAIT_TARGET_MINUTES
        assert set(by_esi) == {1, 2, 3, 4, 5}
