import fs from "fs";
import path from "path";

const dir = path.join(__dirname, "../../../../public/assets/nature");

describe("nature asset pack", () => {
  it("ships every file the loader requests, with credits", () => {
    const source = fs.readFileSync(path.join(__dirname, "natureAssets.js"), "utf8");
    const requested = [...source.matchAll(/"([a-z_]+\.(?:jpg|gltf))"/g)].map((m) => m[1]);
    expect(requested.length).toBeGreaterThan(8);
    requested.forEach((file) => expect({ file, exists: fs.existsSync(path.join(dir, file)) }).toEqual({ file, exists: true }));
    expect(fs.existsSync(path.join(dir, "CREDITS.md"))).toBe(true);
  });

  it("keeps glTF buffers next to their glTF files and has no texture references", () => {
    ["rocks.gltf", "fern.gltf"].forEach((file) => {
      const gltf = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      gltf.buffers.forEach((buffer) => expect(fs.existsSync(path.join(dir, buffer.uri))).toBe(true));
      expect(gltf.images).toBeUndefined();
    });
  });

  it("stays small enough to stream in the background", () => {
    const total = fs.readdirSync(dir).reduce((sum, f) => sum + fs.statSync(path.join(dir, f)).size, 0);
    expect(total).toBeLessThan(2.2 * 1024 * 1024);
  });
});
