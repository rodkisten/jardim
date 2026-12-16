export function navigationCapacity(
  width: number,
  total: number,
  itemWidth = 64,
) {
  const slots = Math.max(1, Math.floor(width / itemWidth))
  return slots >= total ? total : Math.max(0, slots - 1)
}
