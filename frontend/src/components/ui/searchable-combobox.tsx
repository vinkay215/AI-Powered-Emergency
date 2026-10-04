"use client";

import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SearchableComboboxOption = {
  value: string;
  label: string;
};

type Props = {
  id: string;
  value?: string;
  options: readonly SearchableComboboxOption[];
  onValueChange: (value: string) => void;
  placeholder: string;
  emptyMessage?: string;
  disabled?: boolean;
  "aria-invalid"?: boolean;
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi")
    .trim();
}

export function SearchableCombobox({
  id,
  value,
  options,
  onValueChange,
  placeholder,
  emptyMessage = "Không tìm thấy kết quả",
  disabled,
  "aria-invalid": ariaInvalid,
}: Props) {
  const selected = options.find((option) => option.value === value) ?? null;

  return (
    <Combobox.Root<SearchableComboboxOption>
      items={options}
      value={selected}
      onValueChange={(option) => onValueChange(option?.value ?? "")}
      itemToStringLabel={(option) => option.label}
      isItemEqualToValue={(option, selectedOption) => option.value === selectedOption.value}
      filter={(option, query) => normalize(option.label).includes(normalize(query))}
      disabled={disabled}
      autoHighlight
    >
      <Combobox.InputGroup
        className={cn(
          "relative flex h-9 w-full items-center rounded-lg border border-input bg-background shadow-xs transition-colors",
          "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
          "has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:ring-3 has-[[aria-invalid=true]]:ring-destructive/20",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <Combobox.Input
          id={id}
          placeholder={placeholder}
          aria-invalid={ariaInvalid || undefined}
          className="h-full min-w-0 flex-1 bg-transparent px-3 pr-16 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />
        <div className="absolute inset-y-0 right-0 flex items-center">
          {value && !disabled && (
            <Combobox.Clear className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground" aria-label="Xóa lựa chọn">
              <X className="size-3.5" />
            </Combobox.Clear>
          )}
          <Combobox.Trigger className="flex size-8 items-center justify-center text-muted-foreground" aria-label="Mở danh sách">
            <ChevronsUpDown className="size-4" />
          </Combobox.Trigger>
        </div>
      </Combobox.InputGroup>
      <Combobox.Portal>
        <Combobox.Positioner className="isolate z-50 outline-none" sideOffset={4}>
          <Combobox.Popup className="w-[var(--anchor-width)] max-w-[var(--available-width)] overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-xl duration-100 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Combobox.Empty className="px-3 py-4 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </Combobox.Empty>
            <Combobox.List className="max-h-[min(16rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 outline-none">
              {(option: SearchableComboboxOption) => (
                <Combobox.Item
                  key={option.value}
                  value={option}
                  className="grid cursor-default grid-cols-[1rem_1fr] items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  <Combobox.ItemIndicator className="col-start-1 text-primary">
                    <Check className="size-3.5" />
                  </Combobox.ItemIndicator>
                  <span className="col-start-2 truncate">{option.label}</span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
