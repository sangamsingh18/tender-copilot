"""Tender risk assessment engine (Phase 6).

Deterministic clause detection over retrieved tender evidence, transparent
scoring and evidence-backed findings. The LLM is optional enrichment; every
finding carries the literal source sentence and its page.
"""
from .engine import analyze_tender, risk_capabilities

__all__ = ["analyze_tender", "risk_capabilities"]
