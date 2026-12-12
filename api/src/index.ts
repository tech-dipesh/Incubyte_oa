import { app } from "@/app"
import { env } from "@/infra/env"

app.listen(env.PORT, () => { console.log(`api on http://localhost:${String(env.PORT)}`) })
