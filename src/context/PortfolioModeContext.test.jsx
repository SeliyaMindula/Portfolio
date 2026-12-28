import { modeFromHash } from "./PortfolioModeContext";

describe("modeFromHash", () => {
  it("shows the landing selector with no hash", () => {
    expect(modeFromHash("")).toBe("landing");
    expect(modeFromHash("#start")).toBe("landing");
  });

  it("keeps existing section links on the classic portfolio", () => {
    ["#home", "#about", "#skills", "#projects", "#qualifications", "#contact"].forEach((hash) =>
      expect(modeFromHash(hash)).toBe("classic")
    );
  });

  it("opens 3D mode for #3d, falling back to classic without WebGL", () => {
    expect(modeFromHash("#3d", true)).toBe("game");
    expect(modeFromHash("#3d", false)).toBe("classic");
  });
});
