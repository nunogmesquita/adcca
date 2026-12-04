# i18n — Centralized Language System

All user-facing text in the frontend lives in this directory.

## Structure

```
src/i18n/
├── pt.ts       # Portuguese language file (all text)
├── t.ts        # Translation helper function
├── types.ts    # TypeScript utility types
├── index.ts    # Public API
└── README.md   # This file
```

## Usage

### Simple string

```tsx
import { t } from "@/i18n";

<h1>{t("pages.home.heroTitle")}</h1>
```

### With placeholders

```tsx
t("enrollment.stepActivities.subtitle", { article: "o", name: "João", count: 5 })
// → "Selecione as atividades em que pretende inscrever o João. (5 disponíveis) *"
```

### Iterating arrays (prose paragraphs)

```tsx
import { pt } from "@/i18n";

{pt.pages.futsal.description.map((p, i) => (
  <p key={i}>{p}</p>
))}
```

## Adding a new string

1. Add the key to `pt.ts` in the appropriate section
2. Use `t("section.key")` in the component
3. For dynamic text, use `{{placeholder}}` syntax in the string and pass params

## Key naming conventions

| Section        | Pattern             | Example                                   |
|----------------|---------------------|-------------------------------------------|
| Common actions | `common.*`          | `common.save`, `common.delete`            |
| Navigation     | `navigation.*`      | `navigation.home`                         |
| Data labels    | `data.*`            | `data.weekdays.MONDAY`                    |
| Public pages   | `pages.<page>.*`    | `pages.home.heroTitle`                    |
| Enrollment     | `enrollment.*`      | `enrollment.stepAthlete.fullName`         |
| Admin          | `admin.<feature>.*` | `admin.athletes.title`                    |
| Auth           | `auth.*`            | `auth.login.title`                        |
| Components     | `components.*`      | `components.documentUpload.clickToSelect` |

## Adding a new language

1. Create `en.ts` with the same structure as `pt.ts`
2. In `t.ts`, swap the import from `pt` to the desired language (or add a language-switching mechanism)
3. All components will automatically use the new language — no component changes needed
