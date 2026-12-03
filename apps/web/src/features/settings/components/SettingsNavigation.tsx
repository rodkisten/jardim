import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { categories } from '../lib/categories';
export function SettingsNavigation() { return (
        <nav
          aria-label="Categorias de configurações"
          className="divide-y divide-border rounded-2xl border border-border bg-card px-4"
        >
          {categories.map(({ id, title, description, icon: Icon }) => (
            <Link
              key={id}
              to="/settings"
              search={{ section: id }}
              className="flex min-h-20 items-center gap-3 py-4"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-foreground">{description}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </nav>
); }
