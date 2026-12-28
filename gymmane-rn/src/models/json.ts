/** The decoded shape of GymMane's persisted JSON document. */
export type JsonValue = string | number | boolean | null | JsonValue[] | Json;
export interface Json {
  [key: string]: JsonValue | undefined;
}
