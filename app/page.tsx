import type { Metadata } from "next";
import Game from "./game";

export const metadata: Metadata = {
  title: "Hành Trình Tri Thức",
  description:
    "Codex is building the first version. It’ll appear here automatically when it’s ready.",
  other: {
    "codex-preview": "development",
  },
};

export default function Home() {
  return <Game />;
}
