import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function redirectWithCookies(
  request: NextRequest,
  sourceResponse: NextResponse,
  pathname: string,
  searchParams?: Record<string, string>
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });
  }
  const redirectResponse = NextResponse.redirect(url);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  // Always create a new client on each request.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value)
          );
        },
      },
    }
  );

  const { pathname } = request.nextUrl;

  // API routes enforce their own JSON 401/403 checks; still refresh cookies below.
  const isApiRoute = pathname.startsWith("/api/");
  const isAuthPage = pathname === "/" || pathname === "/login";
  const isAdminRoute = pathname.startsWith("/admin");
  const isGuruRoute = pathname.startsWith("/guru");

  // Validate session against Supabase Auth server (detects revoked/banned accounts immediately).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isApiRoute) {
    return supabaseResponse;
  }

  // Unauthenticated access to protected areas -> redirect to /login.
  if (!user) {
    if (isAdminRoute || isGuruRoute) {
      return redirectWithCookies(request, supabaseResponse, "/login");
    }
    return supabaseResponse;
  }

  // Authenticated user on / , /login , /admin* , or /guru* -> check role & active status from `akun`.
  if (isAuthPage || isAdminRoute || isGuruRoute) {
    const { data: akun, error: akunError } = await supabase
      .from("akun")
      .select("peran, aktif")
      .eq("id", user.id)
      .maybeSingle();

    if (akunError) {
      if (isAdminRoute || isGuruRoute) {
        return redirectWithCookies(request, supabaseResponse, "/login", {
          error: "akun",
        });
      }
      return supabaseResponse;
    }

    if (!akun || !akun.aktif) {
      if (isAdminRoute || isGuruRoute) {
        return redirectWithCookies(request, supabaseResponse, "/login", {
          error: "inactive",
        });
      }
      return supabaseResponse;
    }

    if (isAuthPage) {
      if (akun.peran === "admin") {
        return redirectWithCookies(request, supabaseResponse, "/admin");
      }
      if (akun.peran === "guru") {
        return redirectWithCookies(request, supabaseResponse, "/guru");
      }
      // Siswa accounts use Android app; stay on login screen with notice.
      return supabaseResponse;
    }

    if (isAdminRoute && akun.peran !== "admin") {
      if (akun.peran === "guru") {
        return redirectWithCookies(request, supabaseResponse, "/guru");
      }
      return redirectWithCookies(request, supabaseResponse, "/login", {
        error: "siswa",
      });
    }

    if (isGuruRoute && akun.peran !== "guru") {
      if (akun.peran === "admin") {
        return redirectWithCookies(request, supabaseResponse, "/admin");
      }
      return redirectWithCookies(request, supabaseResponse, "/login", {
        error: "siswa",
      });
    }
  }

  return supabaseResponse;
}
