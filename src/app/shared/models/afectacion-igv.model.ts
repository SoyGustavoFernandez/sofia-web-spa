// Mirrors the backend AfectacionIgv enum, which travels as a number
export enum AfectacionIgv {
  Gravado = 0,
  Exonerado = 1,
  Inafecto = 2,
}

export const AFECTACIONES_IGV = [
  AfectacionIgv.Gravado,
  AfectacionIgv.Exonerado,
  AfectacionIgv.Inafecto,
] as const;
