import type { ComponentType, ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  icon?: ComponentType;
  /** One plain sentence about what to do next. */
  children?: ReactNode;
  action?: ReactNode;
}

/** For a panel or list with nothing in it yet. */
export function EmptyState({ title, icon: Icon, children, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      {Icon && (
        <span className="empty-icon">
          <Icon />
        </span>
      )}
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
