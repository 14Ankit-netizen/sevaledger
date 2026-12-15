export const formatCurrency = (amount) => {
  const value = Number(amount) || 0;
  return "₹" + value.toLocaleString("en-IN");
};

export const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};