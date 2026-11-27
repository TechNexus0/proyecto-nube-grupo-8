
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from typing import List
from bson import ObjectId
from datetime import datetime

from models import Libro, LibroCreate, LibroUpdate
from database import coleccion_libros, verificar_conexion

app = FastAPI(
    title="API Biblioteca - SENA ADSO",
    description="API Biblioteca asíncrona con FastAPI y MongoDB (FARM Stack)",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_db_client():
    await verificar_conexion()


@app.get("/", tags=["Raíz"])
async def root():
    return {
        "mensaje": "Bienvenido a la API Biblioteca",
        "documentacion": "/docs"
    }


@app.post(
    "/libros",
    response_model=Libro,
    status_code=status.HTTP_201_CREATED,
    tags=["Libros"],
    summary="Agregar un nuevo libro en MongoDB"
)
async def create_libro(libro_in: LibroCreate):
    libro_existente = await coleccion_libros.find_one({"titulo": libro_in.titulo})

    if libro_existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe un libro registrado con ese título '{libro_in.titulo}'."
        )

    nueva_libro = libro_in.model_dump()
    nueva_libro["fecha_creacion"] = datetime.now()

    resultado = await coleccion_libros.insert_one(nueva_libro)

    tarea_creada = await coleccion_libros.find_one({"_id": resultado.inserted_id})

    return tarea_creada


@app.get(
    "/libros",
    response_model=List[Libro],
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Listar todas las libros"
)
async def get_tareas():
    libros = []
    cursor = coleccion_libros.find()

    async for documento in cursor:
        libros.append(documento)

    return libros


@app.get(
    "/libros/{id}",
    response_model=Libro,
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Buscar libro por ObjectId"
)
async def get_tarea_por_id(id: str):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectId válido de MongoDB."
        )

    libro = await coleccion_libros.find_one({"_id": ObjectId(id)})

    if libro:
        return libro

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"La libro con ID '{id}' no fue encontrada en la base de datos."
    )


@app.put(
    "/libros/{id}",
    response_model=Libro,
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Actualizar estado o campos de una libro"
)
async def update_tarea(id: str, libro_update: LibroUpdate):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectId válido."
        )

    datos_a_actualizar = libro_update.model_dump(exclude_unset=True)

    if len(datos_a_actualizar) > 0:
        resultado_actualizacion = await coleccion_libros.update_one(
            {"_id": ObjectId(id)},
            {"$set": datos_a_actualizar}
        )

        if resultado_actualizacion.modified_count == 1 or resultado_actualizacion.matched_count == 1:
            tarea_modificada = await coleccion_libros.find_one({"_id": ObjectId(id)})
            return tarea_modificada

    tarea_existente = await coleccion_libros.find_one({"_id": ObjectId(id)})

    if tarea_existente:
        return tarea_existente

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"No es posible actualizar. La libro con ID '{id}' no existe."
    )


@app.delete(
    "/libros/{id}",
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Eliminar libro de MongoDB"
)
async def delete_tarea(id: str):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectId válido."
        )

    resultado_eliminacion = await coleccion_libros.delete_one(
        {"_id": ObjectId(id)}
    )

    if resultado_eliminacion.deleted_count == 1:
        return {"mensaje": f"Libro con ID '{id}' eliminada exitosamente de MongoDB."}

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"No es posible eliminar. La libro con ID '{id}' no existe en la base de datos."
    )