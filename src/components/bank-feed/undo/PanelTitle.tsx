export function PanelTitle({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
      {icon}
      {children}
    </p>
  );
}
