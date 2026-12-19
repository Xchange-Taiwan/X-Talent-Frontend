import * as Popover from '@radix-ui/react-popover';
import { ChevronDown, ChevronUp, ListFilter } from 'lucide-react';
import React, { useCallback, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  buildFilterApplyAnalyticsAttrs,
  clearFilterDraft,
  createFilterDraft,
  draftToSelectFilters,
  type FilterDraft,
  type FilterOptions,
  type SelectFilters,
  setFilterDraftValue,
} from '@/lib/mentor/mentorPoolQuery';

export type { FilterOptions, SelectFilters };

interface MentorFilterDropdownProps {
  onChange: (filters: SelectFilters) => void;
  filterOptions: FilterOptions;
  selectOptions: SelectFilters;
}

const MentorFilterDropdown = ({
  onChange,
  filterOptions,
  selectOptions,
}: MentorFilterDropdownProps): JSX.Element => {
  const baseId = useId();
  const [open, setOpen] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<FilterDraft>(() =>
    createFilterDraft(selectOptions)
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setPendingDraft(createFilterDraft(selectOptions));
      setOpen(nextOpen);
    },
    [selectOptions]
  );

  const handleChange = useCallback((field: string, value: string) => {
    setPendingDraft((prev) => setFilterDraftValue(prev, field, value));
  }, []);

  const applyFilters = useCallback(() => {
    onChange(draftToSelectFilters(pendingDraft, filterOptions));
    setOpen(false);
  }, [pendingDraft, filterOptions, onChange]);

  const clearFilters = useCallback(() => {
    setPendingDraft(clearFilterDraft());
  }, []);

  const applyAnalyticsAttrs = buildFilterApplyAnalyticsAttrs(
    pendingDraft,
    filterOptions
  );

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <Button
          variant="outline"
          className="w-full gap-2 font-normal"
          data-analytics-click="mentor_pool_filter_dropdown_open"
          data-analytics-feature="mentor_pool"
          data-analytics-location="filter_bar"
        >
          <div className="flex items-center gap-1">
            <ListFilter className="size-5" />
            <span>篩選</span>
          </div>
          {open ? (
            <ChevronUp className="size-5" />
          ) : (
            <ChevronDown className="size-5" />
          )}
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          className="border-background-border bg-background-white z-[55] flex max-h-[calc(var(--radix-popover-content-available-height)-8px)] w-[320px] flex-col rounded-md border shadow-xl"
          sideOffset={8}
          collisionPadding={8}
        >
          <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-2">
            {Object.entries(filterOptions).map(([key, { name, options }]) => {
              const triggerId = `${baseId}-${key}`;
              const selectedValue = pendingDraft[key]?.join(',') ?? '';
              return (
                <div key={key} className="flex flex-col gap-2">
                  <label
                    htmlFor={triggerId}
                    className="text-text-primary text-sm font-medium capitalize"
                  >
                    {name}
                  </label>
                  <Select
                    value={selectedValue}
                    onValueChange={(val) => handleChange(key, val)}
                  >
                    <SelectTrigger id={triggerId}>
                      <SelectValue placeholder={`請選擇${name}`} />
                    </SelectTrigger>

                    <SelectContent
                      position="popper"
                      side="bottom"
                      className="z-[60] max-h-60"
                    >
                      <SelectGroup>
                        <SelectLabel>{name}</SelectLabel>
                        {options.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
          <div className="border-background-border flex gap-2 border-t p-4 pt-3">
            <Button
              className="w-full"
              onClick={applyFilters}
              {...applyAnalyticsAttrs}
            >
              套用
            </Button>
            <Button
              className="w-full"
              variant="outline"
              onClick={clearFilters}
              data-analytics-click="mentor_pool_dropdown_clear_all"
              data-analytics-feature="mentor_pool"
              data-analytics-location="filter_dropdown"
            >
              清除全部
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export default MentorFilterDropdown;
