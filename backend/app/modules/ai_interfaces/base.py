"""Abstract AI service interfaces and NotConfiguredProvider per SPEC §15."""
from abc import ABC, abstractmethod
from typing import Any


class AINotConfiguredError(RuntimeError):
    """Raised when an AI service is invoked without an active provider."""

    def __init__(self, service_name: str) -> None:
        super().__init__(f"AI service '{service_name}' is not enabled or configured in this build.")


class NotConfiguredProvider:
    """Default provider raising clear 'AI not enabled' errors."""

    @staticmethod
    def raise_not_configured(service_name: str) -> None:
        raise AINotConfiguredError(service_name)


class EmergencyExtractionService(ABC):
    """Abstract interface for extracting structured fields from natural language messages."""

    @abstractmethod
    def extract_emergency_details(self, message: str) -> dict[str, Any]:
        """Extract structured emergency details from text."""
        NotConfiguredProvider.raise_not_configured("EmergencyExtractionService")
        return {}


class PriorityRecommendationService(ABC):
    """Abstract interface for explainable priority recommendations."""

    @abstractmethod
    def recommend_priority(self, case_data: dict[str, Any]) -> dict[str, Any]:
        """Recommend priority with explainable factors."""
        NotConfiguredProvider.raise_not_configured("PriorityRecommendationService")
        return {}


class DuplicateDetectionService(ABC):
    """Abstract interface for duplicate and conflict detection."""

    @abstractmethod
    def check_duplicates(self, case_data: dict[str, Any]) -> dict[str, Any]:
        """Detect possible duplicate or suspicious reports."""
        NotConfiguredProvider.raise_not_configured("DuplicateDetectionService")
        return {}


class ResourceRecommendationService(ABC):
    """Abstract interface for matching recommendations."""

    @abstractmethod
    def recommend_resources(self, case_id: str) -> dict[str, Any]:
        """Recommend resources based on urgency, distance, capability."""
        NotConfiguredProvider.raise_not_configured("ResourceRecommendationService")
        return {}


class EmergencyVerificationService(ABC):
    """Abstract interface for emergency report cross-checking."""

    @abstractmethod
    def verify_report(self, report_id: str) -> dict[str, Any]:
        """Cross-check report with corroborating alerts/data."""
        NotConfiguredProvider.raise_not_configured("EmergencyVerificationService")
        return {}
