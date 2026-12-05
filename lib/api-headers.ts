type ApiHandler = (request: Request, headers: Headers) => Response | Promise<Response>;

export function withApiHeaders(handler: ApiHandler) {
  return async (request: Request): Promise<Response> => {
    const headers = new Headers({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
    });

    return handler(request, headers);
  };
}

export const apiOptions = withApiHeaders((_request, headers) => new Response(null, { headers }));
