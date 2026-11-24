"""AI interface seams (future integration per SPEC §15)."""
from app.modules.ai_interfaces.base import (
    AINotConfiguredError,
    DuplicateDetectionService,
    EmergencyExtractionService,
    EmergencyVerificationService,
    NotConfiguredProvider,
    PriorityRecommendationService,
    ResourceRecommendationService,
)

__all__ = [
    "EmergencyExtractionService",
    "PriorityRecommendationService",
    "DuplicateDetectionService",
    "ResourceRecommendationService",
    "EmergencyVerificationService",
    "AINotConfiguredError",
    "NotConfiguredProvider",
]
