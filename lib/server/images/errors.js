export class EngineError extends Error {
  constructor(code, msg) { super(msg); this.code = code; }   // not_configured | quota | busy | bad_request | error
}
