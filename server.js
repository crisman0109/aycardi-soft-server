
const http = require("http");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;

const PLATAFORMAS = [
  {
    nombre: "Instagram",
    dominios: ["instagram.com"]
  },
  {
    nombre: "Facebook",
    dominios: ["facebook.com", "fb.watch", "fb.com"]
  },
  {
    nombre: "TikTok",
    dominios: ["tiktok.com"]
  }
];

function identificarPlataforma(host) {
  for (const plataforma of PLATAFORMAS) {
    if (
      plataforma.dominios.some(
        dominio => host === dominio || host.endsWith("." + dominio)
      )
    ) {
      return plataforma.nombre;
    }
  }

  return null;
}

function responder(res, codigo, datos) {
  res.writeHead(codigo, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });

  res.end(JSON.stringify(datos));
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let cuerpo = "";

    req.on("data", parte => {
      cuerpo += parte;

      if (cuerpo.length > 10000) {
        reject(new Error("Solicitud demasiado grande"));
        req.destroy();
      }
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(cuerpo || "{}"));
      } catch {
        reject(new Error("Formato JSON incorrecto"));
      }
    });

    req.on("error", reject);
  });
}

const servidor = http.createServer(async (req, res) => {

  if (req.method === "OPTIONS") {
    return responder(res, 204, {});
  }

  if (req.method === "GET" && req.url === "/health") {
    return responder(res, 200, {
      aplicacion: "AYCARDI-SOFT",
      servidor: "Activo",
      version: "1.0.0"
    });
  }

  if (req.method === "POST" && req.url === "/api/analyze") {
    try {
      const datos = await leerCuerpo(req);
      const enlace = String(datos.url || "").trim();

      if (!enlace) {
        return responder(res, 400, {
          correcto: false,
          mensaje: "Debes proporcionar un enlace."
        });
      }

      let direccion;

      try {
        direccion = new URL(enlace);
      } catch {
        return responder(res, 400, {
          correcto: false,
          mensaje: "El enlace no es válido."
        });
      }

      if (direccion.protocol !== "https:") {
        return responder(res, 400, {
          correcto: false,
          mensaje: "Solo se permiten enlaces HTTPS."
        });
      }

      const plataforma = identificarPlataforma(
        direccion.hostname.toLowerCase()
      );

      if (!plataforma) {
        return responder(res, 200, {
          correcto: true,
          plataforma: "Desconocida",
          compatible: false,
          mensaje: "Esta plataforma no está reconocida."
        });
      }

      const esMp4 =
        direccion.pathname.toLowerCase().endsWith(".mp4");

      return responder(res, 200, {
        correcto: true,
        plataforma,
        compatible: true,
        descargaDirecta: esMp4,
        mensaje: esMp4
          ? "Enlace directo de video reconocido."
          : "Plataforma reconocida. Se necesita una fuente de video autorizada para obtener el archivo.",
        url: direccion.href
      });

    } catch (error) {
      return responder(res, 400, {
        correcto: false,
        mensaje: error.message
      });
    }
  }

  return responder(res, 404, {
    correcto: false,
    mensaje: "Ruta no encontrada."
  });
});

servidor.listen(PORT, "0.0.0.0", () => {
  console.log("AYCARDI-SOFT servidor activo en puerto " + PORT);
});
