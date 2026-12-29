from itertools import count
from fastapi import FastAPI, HTTPException, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from datetime import date
import json
from pathlib import Path
app = FastAPI()
FICHIER = Path("data.json")
DOSSIER_FRONTEND = Path(__file__).parent / "frontend"

app.mount(
    "/static",
    StaticFiles(directory=DOSSIER_FRONTEND),
    name="static",
)


@app.get("/", include_in_schema=False)
def afficher_frontend():
    return FileResponse(DOSSIER_FRONTEND / "index.html")

class CompteCreate(BaseModel):
    RIB: int = Field(...)
    Solde : float = Field(...)
    Propriétaire : str = Field(...,min_length=3)
    Date_création : date

class Compte(CompteCreate):
    id: int

class ComptePatch(BaseModel):
     Solde: float = Field(..., gt=0)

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

@app.patch("/comptes/{Compte_id}")
def update_Compte(Compte_id: int,data: ComptePatch) -> Compte:

    compteTrouve = find_Compte(Compte_id)

    if data.Solde > compteTrouve.Solde:
        raise HTTPException(status_code=402,
            detail="Insufficient funds"
        )

    compteTrouve.Solde = data.Solde


    Comptes[Compte_id] = compteTrouve

    sauvegarder_comptes()

    return compteTrouve

@app.delete("/comptes/{Compte_id}", status_code=204)
def delete_Compte(Compte_id: int):

    compteTrouve = find_Compte(Compte_id)

    del Comptes[Compte_id]

    sauvegarder_comptes()

    return Response(status_code=204)