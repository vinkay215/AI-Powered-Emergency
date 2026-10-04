"use client";

import { useState, type ReactElement } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type LanguageCode = "vi" | "en";

export function LanguageDropdown({ trigger }: { trigger: ReactElement }) {
  const [language, setLanguage] = useState<LanguageCode>(() => {
    if (typeof window === "undefined") return "vi";
    return window.localStorage.getItem("triageflow-language") === "en" ? "en" : "vi";
  });

  function changeLanguage(value: string) {
    const nextLanguage = value as LanguageCode;
    setLanguage(nextLanguage);
    document.documentElement.lang = nextLanguage;
    window.localStorage.setItem("triageflow-language", nextLanguage);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup value={language} onValueChange={changeLanguage}>
          <DropdownMenuRadioItem value="vi">Tiếng Việt</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
