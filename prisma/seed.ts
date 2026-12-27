import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function main() {
  await db.match.upsert({where:{id:'demo'},update:{},create:{id:'demo',name:'India Premier League · Exhibition',teamA:'Mumbai Meteors',teamB:'Chennai Chargers'}});
}
void main().finally(()=>db.$disconnect());
