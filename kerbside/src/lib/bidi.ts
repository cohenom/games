/** Keeps names, codes and ranges reading left to right inside a Hebrew sentence. */
export const ltr = (text: string) => `\u2066${text}\u2069`;
/** Isolates text that could be in either language, such as a person's name. */
export const auto = (text: string) => `\u2068${text}\u2069`;
