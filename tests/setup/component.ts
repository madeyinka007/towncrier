import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, vi } from "vitest";

// next/image needs the build-time loader config; tests render a plain <img> with the same alt/src.
vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    fill: _fill,
    priority: _priority,
    preload: _preload,
    fetchPriority: _fp,
    loading: _loading,
    sizes: _sizes,
    unoptimized: _u,
    ...rest
  }: Record<string, unknown>) =>
    createElement("img", { src: String(src), alt: String(alt ?? ""), ...rest }),
}));

afterEach(() => {
  cleanup();
});
