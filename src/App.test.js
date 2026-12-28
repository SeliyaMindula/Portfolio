import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
import { PROFILE } from "./data/portfolio";

jest.mock("./components/common/ParticleField", () => () => null);
jest.mock("./components/common/MorphBlobCanvas", () => () => null);

describe("App", () => {
  beforeEach(() => {
    window.location.hash = "";
  });

  it("shows the landing screen with both viewing modes", () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: PROFILE.fullName })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Explore in 3D/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /View Classic Portfolio/i })).toBeInTheDocument();
  });

  it("opens the classic portfolio with its sections", async () => {
    render(<App />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /View Classic Portfolio/i }));
    });
    expect(window.location.hash).toBe("#home");
    expect(await screen.findByText(PROFILE.intro)).toBeInTheDocument();
  });

  it("explains when WebGL is unavailable instead of entering 3D", async () => {
    render(<App />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Explore in 3D/i }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/needs WebGL/i);
    expect(window.location.hash).not.toBe("#3d");
  });
});
