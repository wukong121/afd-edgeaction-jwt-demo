// Same as jwtauth/edge_actions.d.ts — captured from official dev container

export type CdnOrigin = {
  id: number;
  name: string;
  weight: number;
  priority: number;
  is_healthy: boolean;
};

export type EdgeActionEvent = {
  request: HttpRequest;
  origin_data: Array<CdnOrigin>;
  response: HttpResponse;
  hook_point: number;
  context: { [key in string]: string };
  origin: OriginSelection;
};

export type HttpRequest = {
  uri: string;
  method: string;
  query_string: string;
  headers: { [key in string]: string };
  body: string;
};

export type HttpResponse = {
  response_code: number;
  headers: { [key in string]: string };
  body: string;
  set_cookie_headers: Array<string>;
};

export type OriginSelection = { id: number };
