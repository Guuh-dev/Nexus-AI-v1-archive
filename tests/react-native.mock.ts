export const Platform = {
  OS: "web",
  select: <T>(values: { web?: T; default?: T }): T | undefined =>
    values.web ?? values.default,
};
