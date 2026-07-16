import "@testing-library/jest-dom";
import React from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "../../context/ThemeContext";
import ThemeControl from "../../components/ThemeControl/ThemeControl";

describe("ThemeControl", () => {
  beforeEach(() => localStorage.clear());

  test("persists and applies an explicit dark theme", async () => {
    const user = userEvent.setup();
    render(<ThemeProvider><ThemeControl /></ThemeProvider>);
    await act(async () => user.click(screen.getByRole("button", { name: /switch to dark/i })));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem("lca-theme")).toBe("dark");
  });

  test("renders a single toggle with the next theme announced", () => {
    render(<ThemeProvider><ThemeControl /></ThemeProvider>);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /switch to dark/i })).toBeInTheDocument();
  });
});
