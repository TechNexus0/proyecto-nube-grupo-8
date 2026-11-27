
from motor.motor_asyncio import AsyncIOMotorClient
from decouple import config

MONGODB_URL = config("MONGODB_URL")
DATABASE_NAME = config("DATABASE_NAME")

client = AsyncIOMotorClient(MONGODB_URL)

database = client[DATABASE_NAME]

coleccion_libros = database["biblioteca"]


async def verificar_conexion():
    try:
        await client.admin.command("ping")
        print(f"Conexión exitosa a MongoDB - Base de Datos: '{DATABASE_NAME}'")
    except Exception as e:
        print(f"Error de conexión a MongoDB: {e}")
