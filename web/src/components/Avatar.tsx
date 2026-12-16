type Props = {
  url: string | null | undefined;
  name: string;
  alt?: string;
  size?: "sm" | "lg";
};

export function Avatar({ url, name, alt = "", size = "sm" }: Props) {
  const cls = size === "lg" ? "avatar avatar-lg" : "avatar";
  if (url) return <img className={cls} src={url} alt={alt} referrerPolicy="no-referrer" />;
  return (
    <span className={`${cls} avatar-fallback`} aria-hidden="true">
      {(name || "?")[0]?.toUpperCase()}
    </span>
  );
}
