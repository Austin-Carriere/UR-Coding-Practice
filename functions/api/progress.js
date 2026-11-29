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

        const result = await env.DB
            .prepare(`
                SELECT *
                FROM level_progress
                WHERE player_id = ?
            `)
            .bind(playerID)
            .all();

        return Response.json({
            success: true,
            progress: result.results
        });

    } catch (error) {
        console.error("Progress retrieval error:", error);

        return Response.json({
            success: false,
            error: "Failed to retrieve progress."
        }, { status: 500 });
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

        const { levelID, completed, state, data } = await request.json();

        if (typeof levelID !== "string" || levelID.length === 0) {
            return Response.json(
                { success: false, error: "Invalid level ID." },
                { status: 400 }
            );
        }

        await env.DB.prepare(`
            INSERT INTO level_progress (
                player_id,
                level_id,
                completed,
                state,
                data,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(player_id, level_id)
            DO UPDATE SET
                completed = excluded.completed,
                state = excluded.state,
                data = excluded.data,
                updated_at = CURRENT_TIMESTAMP
        `).bind(
            playerID,
            levelID,
            completed ? 1 : 0,
            state ?? null,
            data ?? null
        ).run();

        return Response.json({ success: true });

    } catch (error) {
        console.error("Progress saving error:", error);

        return Response.json(
            { success: false, error: "Failed to save progress." },
            { status: 500 }
        );
    }
}