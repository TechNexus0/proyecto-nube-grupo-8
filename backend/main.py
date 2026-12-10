from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from typing import List
from bson import ObjectId
from datetime import datetime

from models import (
    Libro,
    LibroCreate,
    LibroUpdate,
    HistorialLector,
    HistorialLectorCreate,
)
from database import (
    coleccion_prestamos,
    coleccion_historial_lectores,
    verificar_conexion,
)

app = FastAPI(
    title="API Biblioteca Municipal 'Saber' - SENA ADSO",
    description="API asíncrona con FastAPI y MongoDB",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_db_client():
    await verificar_conexion()


@app.get("/", tags=["Raíz"])
async def root():
    return {
        "mensaje": "Bienvenido a la API Biblioteca Municipal 'Saber'",
        "documentacion": "/docs",
    }


@app.post(
    "/libros",
    response_model=Libro,
    status_code=status.HTTP_201_CREATED,
    tags=["Libros"],
    summary="Agregar un nuevo libro en MongoDB",
)
async def create_libro(libro_in: LibroCreate):
    libro_existente = await coleccion_prestamos.find_one(
        {"codigo_isbn": libro_in.codigo_isbn}
    )

    if libro_existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe un libro registrado con el ISBN '{libro_in.codigo_isbn}'.",
        )

    nuevo_libro = libro_in.model_dump()
    nuevo_libro["fecha_creacion"] = datetime.now()

    resultado = await coleccion_prestamos.insert_one(nuevo_libro)
    libro_creado = await coleccion_prestamos.find_one({"_id": resultado.inserted_id})

    return libro_creado


@app.get(
    "/libros",
    response_model=List[Libro],
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Listar todos los libros",
)
async def get_libros():
    libros = []
    cursor = coleccion_prestamos.find()

    async for documento in cursor:
        libros.append(documento)

    return libros


@app.get(
    "/libros/{id}",
    response_model=Libro,
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Buscar libro por ObjectId",
)
async def get_libro_por_id(id: str):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectId válido de MongoDB.",
        )

    libro = await coleccion_prestamos.find_one({"_id": ObjectId(id)})

    if libro:
        return libro

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"El libro con ID '{id}' no fue encontrado en la base de datos.",
    )


@app.put(
    "/libros/{id}",
    response_model=Libro,
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Actualizar estado o campos de un libro",
)
async def update_libro(id: str, libro_update: LibroUpdate):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectId válido.",
        )

    datos_a_actualizar = libro_update.model_dump(exclude_unset=True)

    if len(datos_a_actualizar) > 0:
        resultado_actualizacion = await coleccion_prestamos.update_one(
            {"_id": ObjectId(id)},
            {"$set": datos_a_actualizar},
        )

        if (
            resultado_actualizacion.modified_count == 1
            or resultado_actualizacion.matched_count == 1
        ):
            libro_modificado = await coleccion_prestamos.find_one({"_id": ObjectId(id)})
            return libro_modificado

    libro_existente = await coleccion_prestamos.find_one({"_id": ObjectId(id)})

    if libro_existente:
        return libro_existente

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"No es posible actualizar. El libro con ID '{id}' no existe.",
    )


@app.delete(
    "/libros/{id}",
    status_code=status.HTTP_200_OK,
    tags=["Libros"],
    summary="Eliminar libro de MongoDB",
)
async def delete_libro(id: str):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectId válido.",
        )

    resultado_eliminacion = await coleccion_prestamos.delete_one(
        {"_id": ObjectId(id)}
    )

    if resultado_eliminacion.deleted_count == 1:
        return {"mensaje": f"Libro con ID '{id}' eliminado exitosamente de MongoDB."}

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"No es posible eliminar. El libro con ID '{id}' no existe en la base de datos.",
    )


@app.get(
    "/historial_lectores",
    response_model=List[HistorialLector],
    status_code=status.HTTP_200_OK,
    tags=["Historial"],
    summary="Listar todo el historial de lectores",
)
async def get_historial():
    historial = []
    cursor = coleccion_historial_lectores.find()

    async for documento in cursor:
        historial.append(documento)

    return historial


@app.post(
    "/historial_lectores",
    response_model=HistorialLector,
    status_code=status.HTTP_201_CREATED,
    tags=["Historial"],
    summary="Registrar operación vinculada a un libro existente",
)
async def create_historial(historial_in: HistorialLectorCreate):
    if not ObjectId.is_valid(historial_in.libro_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"El libro_id '{historial_in.libro_id}' no es un ObjectId válido o no existe.",
        )

    libro_existe = await coleccion_prestamos.find_one(
        {"_id": ObjectId(historial_in.libro_id)}
    )

    if not libro_existe:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No existe un libro con ID '{historial_in.libro_id}' en la colección prestamos.",
        )

    nuevo_registro = historial_in.model_dump()
    nuevo_registro["fecha_registro"] = datetime.now()

    resultado = await coleccion_historial_lectores.insert_one(nuevo_registro)
    registro_creado = await coleccion_historial_lectores.find_one(
        {"_id": resultado.inserted_id}
    )

    return registro_creado


@app.get(
    "/estadisticas",
    status_code=status.HTTP_200_OK,
    tags=["Estadísticas"],
    summary="Indicadores clave del negocio desde MongoDB",
)
async def get_estadisticas():
    total_catalogo = await coleccion_prestamos.count_documents({})
    inactivos_agotados = await coleccion_prestamos.count_documents({"prestado": True})
    activos_disponibles = await coleccion_prestamos.count_documents({"prestado": False})
    total_operaciones = await coleccion_historial_lectores.count_documents({})

    return {
        "total_catalogo": total_catalogo,
        "activos_disponibles": activos_disponibles,
        "inactivos_agotados": inactivos_agotados,
        "total_operaciones": total_operaciones,
    }