/**
 * The names of a controller's methods, so a typed list that names one — the public
 * endpoints, the route policies — fails to compile when it is renamed.
 */
export type MethodName<Controller> = {
  [Key in keyof Controller]: Controller[Key] extends (
    ...methodArguments: never[]
  ) => unknown
    ? Key
    : never;
}[keyof Controller] &
  string;
