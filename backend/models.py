from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, Annotated
from datetime import datetime
from bson import ObjectId
from pydantic_core import core_schema


class _ObjectIdPydanticAnnotation:
    @classmethod
    def __get_pydantic_core_schema__(cls, source_type, handler):
        def validate(v):
            if isinstance(v, ObjectId):
                return str(v)
            if isinstance(v, str) and ObjectId.is_valid(v):
                return v
            raise ValueError("ID inválido de MongoDB (ObjectId)")

        return core_schema.json_or_python_schema(
            json_schema=core_schema.str_schema(),
            python_schema=core_schema.no_info_plain_validator_function(validate),
            serialization=core_schema.to_string_ser_schema(),
        )


PyObjectId = Annotated[str, _ObjectIdPydanticAnnotation]


class LibroBase(BaseModel):
    titulo: str = Field(
        ...,
        min_length=2,
        max_length=150,
        description="Título del libro",
        examples=["Cien años de soledad"]
    )
    autor: str = Field(
        ...,
        min_length=2,
        max_length=120,
        description="Autor del libro",
        examples=["Gabriel García Márquez"]
    )
    codigo_isbn: str = Field(
        ...,
        min_length=5,
        max_length=30,
        description="Código ISBN del libro",
        examples=["978-0307474728"]
    )
    prestado: bool = Field(
        default=False,
        description="Indica si el libro está en préstamo"
    )
    imagen_url: str = Field(
        ...,
        min_length=8,
        description="URL pública de la imagen del libro",
        examples=["https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=600"]
    )


class LibroCreate(LibroBase):
    pass


class LibroUpdate(BaseModel):
    titulo: Optional[str] = Field(None, min_length=2, max_length=150)
    autor: Optional[str] = Field(None, min_length=2, max_length=120)
    codigo_isbn: Optional[str] = Field(None, min_length=5, max_length=30)
    prestado: Optional[bool] = None
    imagen_url: Optional[str] = Field(None, min_length=8)


class Libro(LibroBase):
    id: PyObjectId = Field(
        alias="_id",
        description="Identificador único ObjectId de MongoDB"
    )
    fecha_creacion: datetime = Field(
        default_factory=datetime.now,
        description="Fecha de registro del libro"
    )

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_schema_extra={
            "example": {
                "_id": "654321789abcdef012345678",
                "titulo": "Cien años de soledad",
                "autor": "Gabriel García Márquez",
                "codigo_isbn": "978-0307474728",
                "prestado": False,
                "imagen_url": "https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=600",
                "fecha_creacion": "2026-11-27T10:00:00"
            }
        }
    )


class HistorialLectorBase(BaseModel):
    libro_id: str = Field(
        ...,
        min_length=2,
        description="ID del libro registrado en la colección prestamos",
        examples=["654321789abcdef012345678"]
    )
    lector: str = Field(
        ...,
        min_length=2,
        max_length=120,
        description="Nombre del lector",
        examples=["Ana María Torres"]
    )
    fecha_devolucion: str = Field(
        ...,
        min_length=2,
        max_length=50,
        description="Fecha de devolución o préstamo",
        examples=["2026-12-18"]
    )


class HistorialLectorCreate(HistorialLectorBase):
    pass


class HistorialLector(HistorialLectorBase):
    id: PyObjectId = Field(
        alias="_id",
        description="Identificador único ObjectId de MongoDB"
    )
    fecha_registro: datetime = Field(
        default_factory=datetime.now,
        description="Fecha de registro del movimiento"
    )

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True
    )