'use client';

import { useMemo, useState } from 'react';
import type { Skill } from '@recruit/shared-types';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface SkillPickerProps {
  /** Full skills dictionary (from GET /api/v1/skills). */
  skills: Skill[];
  /** Currently selected skill ids. */
  selected: string[];
  onChange: (skillIds: string[]) => void;
  max?: number;
}

/**
 * Searchable skills selector: filter the dictionary, toggle chips.
 * Used by the jobseeker profile and the job post/edit forms.
 */
export function SkillPicker({ skills, selected, onChange, max = 20 }: SkillPickerProps) {
  const [query, setQuery] = useState('');

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const selectedNames = useMemo(
    () => selected.map((id) => skills.find((skill) => skill.id === id)?.name ?? id),
    [selected, skills],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? skills.filter(
          (skill) =>
            skill.name.toLowerCase().includes(q) || skill.slug.includes(q),
        )
      : skills;
    // Show unselected first so picking new skills is quick.
    return [...matches].sort(
      (a, b) => Number(selectedSet.has(a.id)) - Number(selectedSet.has(b.id)),
    );
  }, [skills, query, selectedSet]);

  function toggle(id: string) {
    if (selectedSet.has(id)) {
      onChange(selected.filter((skillId) => skillId !== id));
    } else if (selected.length < max) {
      onChange([...selected, id]);
    }
  }

  return (
    <div className="space-y-3">
      <Label>Skills ({selected.length}/{max})</Label>

      {selectedNames.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedNames.map((name, index) => (
            <span
              key={`${name}-${index}`}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
            >
              {name}
              <button
                type="button"
                onClick={() => toggle(selected[index])}
                className="hover:text-destructive"
                aria-label={`Remove ${name}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <Input
        type="search"
        placeholder="Search skills…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Search skills"
      />

      <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto rounded-md border p-3">
        {filtered.length === 0 && (
          <p className="text-sm text-muted-foreground">No skills match “{query}”.</p>
        )}
        {filtered.map((skill) => {
          const isSelected = selectedSet.has(skill.id);
          const isFull = !isSelected && selected.length >= max;
          return (
            <button
              key={skill.id}
              type="button"
              disabled={isFull}
              onClick={() => toggle(skill.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-background hover:bg-muted'
              }`}
              aria-pressed={isSelected}
            >
              {skill.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
