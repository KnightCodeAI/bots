"use client";

import dynamic from "next/dynamic";

export const DemoApp = dynamic(() => import("./run"), { ssr: false });
