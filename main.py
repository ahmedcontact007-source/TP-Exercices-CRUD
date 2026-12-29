from itertools import count
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, Field 
from datetime import date
import json
from pathlib import Path
FICHIER = Path("data.json")

app = FastAPI()

class CompteCreate(BaseModel):
    RIB : int = Field(...,min_length=16)
    Solde : float = Field(...)
    Propriétaire : str = Field(...,min_length=5)
    Date_création : date

class Compte(CompteCreate):
    id : int

class ComptePatch(BaseModel):
    RIB : int
    Solde : float
    Propriétaire :  str | None = Field(default=None, min_length=1)
    Date_création : date

Comptes: dict[int, Compte] = {} 
ids = count(1)

def find_Compte(Compte_id: int) -> Compte:
        if Compte_id not in Comptes:
                    raise HTTPException(404, "Acount not found")
        return Comptes[Compte_id]
def sauvegarder_comptes():

    donnees = {
        str(id_compte): compte.model_dump(mode="json")
        for id_compte, compte in Comptes.items()
    }

    with open(FICHIER, "w", encoding="utf-8") as fichier:
        json.dump(
            donnees,
            fichier,
            ensure_ascii=False,
            indent=4
        )



@app.get("/comptes") 
def get_comptes() -> list[Compte]:
       return list(Comptes.values())

@app.get("/comptes/{Compte_id}")
def get_compte(Compte_id: int) -> Compte:
       return find_Compte(Compte_id)

@app.post("/comptes", status_code=201)
def create_compte(data: CompteCreate) -> Compte:

    compte = Compte(
        id=next(ids),
        **data.model_dump()
    )

    Comptes[compte.id] = compte

    sauvegarder_comptes()

    return compte