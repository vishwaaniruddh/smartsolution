export function translateChildren(children, t) {
  if (typeof children === 'string') {
    if (!children.trim()) return children;
    const leading = children.match(/^\s*/)?.[0] || '';
    const trailing = children.match(/\s*$/)?.[0] || '';
    return `${leading}${t(children.trim())}${trailing}`;
  }
  if (Array.isArray(children)) {
    return children.map((child) => (typeof child === 'string' ? translateChildren(child, t) : child));
  }
  return children;
}
