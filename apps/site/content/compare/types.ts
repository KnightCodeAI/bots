import type { ReactNode } from "react";
import type { Row } from "@/components/compare/parts";

export type Questions = readonly (readonly [string, string])[];

export type VsCategory = { id: string; title: string; winner: string; body: ReactNode; verdict: string };

export type VsContent = {
  heading: string;
  lede: string;
  sourcesNote: string;
  rechecked?: string;
  short: ReactNode;
  intro: ReactNode;
  table: Row[];
  categories: VsCategory[];
  pricing: { lead: ReactNode; rows: Row[]; body: ReactNode };
  who: ReactNode[];
  edge: ReactNode;
  questions: Questions;
  verdict: Row[];
  overall: ReactNode;
};

export type Listing = {
  name: string;
  runs: string;
  price: string;
  code: string;
  bestFor: string;
  body: ReactNode;
};

export type AltContent = {
  heading: string;
  lede: string;
  short: ReactNode;
  why: ReactNode;
  heygofer: ReactNode;
  choose: ReactNode[];
  questions: Questions;
};
