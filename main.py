from itertools import count
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, Field
from datetime import date
import json
from pathlib import Path
app = FastAPI()
FICHIER = Path("data.json")

class CompteCreate(BaseModel):
    RIB: int = Field(...)
    Solde : float = Field(...)
    Propriétaire : str = Field(...,min_length=3)
    Date_création : date

class Compte(CompteCreate):
    id: int

class ComptePatch(BaseModel):
    RIB: int 
    Solde : float = Field
    Propriétaire : str | None = Field(default=None, min_length=1)
    Date_création : date

Comptes: dict[int, Compte] = {}

if FICHIER.exists():
    with open(FICHIER, "r", encoding="utf-8") as fichier:
        donnees = json.load(fichier)

    Comptes = {
        int(id_compte): Compte(**compte)
        for id_compte, compte in donnees.items()
    }

ids = count(max(Comptes, default=0) + 1)

def find_Compte(Compte_id: int) -> Compte:
    if Compte_id not in Comptes:
        raise HTTPException(404, "Compte not found")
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

@app.put("/comptes/{Compte_id}")
def replace_Compte(Compte_id: int,data: CompteCreate) -> Compte:
    compteTrouve = find_Compte(Compte_id)
    Compte1 = Compte(id=Compte_id, **data.model_dump())
    if Compte1.Solde > compteTrouve.Solde:
        raise HTTPException(status_code=402,
            detail="Insufficient funds"
        )

    Comptes[Compte_id] = Compte1

    sauvegarder_comptes()

    return Compte1