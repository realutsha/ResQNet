import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "../src/App";
import { toBanglaDigits } from "../src/shared/i18n";

describe("Frontend Foundation & Health Checks", () => {
  it("renders demo banner", () => {
    render(<App />);
    const banner = screen.getByRole("banner");
    expect(banner).toBeInTheDocument();
  });

  it("renders 999 national emergency disclaimer", () => {
    render(<App />);
    const notice = screen.getByText(/৯৯৯/);
    expect(notice).toBeInTheDocument();
  });

  it("correctly converts Latin numerals to Bengali digits when locale is bn", () => {
    expect(toBanglaDigits(999, "bn")).toBe("৯৯৯");
    expect(toBanglaDigits("12345", "bn")).toBe("১২৩৪৫");
    expect(toBanglaDigits("12345", "en")).toBe("12345");
  });
});
