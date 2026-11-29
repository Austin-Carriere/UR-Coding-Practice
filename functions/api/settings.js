import { verifySession } from "./_session.js";

export async function onRequestGet({ request, env }) {
    try {
        const cookie = request.headers.get("Cookie") || "";

        const sessionCookie = cookie
            .split(";")
            .map(value => value.trim())
            .find(value => value.startsWith("session="));

        const token = sessionCookie?.slice("session=".length);

        const playerID = await verifySession(
            token,
            env.SESSION_SECRET
        );

        if (!playerID) {
            return Response.json(
                { success: false, error: "Not logged in." },
                { status: 401 }
            );
        }

        const settings = await env.DB
            .prepare(`
                SELECT max_level, stars
                FROM player_settings
                WHERE player_id = ?
            `)
            .bind(playerID)
            .first();

        return Response.json({
            success: true,
            settings: settings || {
                max_level: 1,
                stars: "[]"
            }
        });

    } catch (error) {
        console.error("Settings retrieval error:", error);

        return Response.json(
            { success: false, error: "Failed to retrieve settings." },
            { status: 500 }
        );
    }
}

export async function onRequestPost({ request, env }) {
    try {
        const cookie = request.headers.get("Cookie") || "";

        const sessionCookie = cookie
            .split(";")
            .map(value => value.trim())
            .find(value => value.startsWith("session="));

        const token = sessionCookie?.slice("session=".length);

        const playerID = await verifySession(
            token,
            env.SESSION_SECRET
        );

        if (!playerID) {
            return Response.json(
                { success: false, error: "Not logged in." },
                { status: 401 }
            );
        }

        const { maxLvl, stars } = await request.json();

        console.log("Settings being saved:", {
        maxLvl: maxLvl,
        stars: Level.getAllStars(),
        maxLvlType: typeof maxLvl
        });

        if (
            !Number.isInteger(maxLvl) ||
            maxLvl < 1 ||
            !Array.isArray(stars) ||
            stars.length > 300 ||
            !stars.every(value => Number.isInteger(value))
        ) {
            return Response.json(
                { success: false, error: "Invalid settings." },
                { status: 400 }
            );
        }

        await env.DB.prepare(`
            INSERT INTO player_settings (
                player_id,
                max_level,
                stars,
                updated_at
            )
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(player_id)
            DO UPDATE SET
                max_level = excluded.max_level,
                stars = excluded.stars,
                updated_at = CURRENT_TIMESTAMP
        `).bind(
            playerID,
            maxLvl,
            JSON.stringify(stars)
        ).run();

        return Response.json({ success: true });

    } catch (error) {
        console.error("Settings saving error:", error);

        return Response.json(
            { success: false, error: "Failed to save settings." },
            { status: 500 }
        );
    }
}