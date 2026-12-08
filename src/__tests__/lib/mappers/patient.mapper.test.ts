import {
  toPatientCreateInput,
  toPatientRegistrationFormValues,
  toPatientUpdateInput,
  toPubertyPayload,
} from "@/lib/mappers/patient.mapper";
import type { PatientRegistrationValues } from "@/lib/validation/patients";

const baseValues: PatientRegistrationValues = {
  name: "Somchai",
  identificationNumber: " AB123 ",
  contactNo: "0812345678",
  gender: "male",
  drugAllergy: "None",
  dateOfBirth: "2015-06-01",
  hasPoorCard: false,
  hasBS2Card: true,
  hasSabaiCard: false,
  registrationRemarks: "  school bus  ",
  scoliosis: "abnormal",
  pallor: true,
  voiceChange: true,
  voiceChangeAge: "11",
  pubarche: false,
  menarche: null,
  thelarche: null,
};

describe("patient.mapper", () => {
  it("maps create and update payloads with the same pediatric screening fields", () => {
    expect(
      toPatientCreateInput(baseValues, {
        patientImage: "data:image/jpeg;base64,x",
        villageCodeId: 2,
        pediatric: true,
      }),
    ).toMatchObject({
      identificationNumber: "AB123",
      registrationRemarks: "school bus",
      scoliosis: "abnormal",
      pallor: true,
      voiceChange: true,
      voiceChangeAge: 11,
      pubarche: false,
    });

    expect(
      toPatientUpdateInput(baseValues, 9, { pediatric: true }),
    ).toMatchObject({
      id: 9,
      identificationNumber: "AB123",
      registrationRemarks: "school bus",
      scoliosis: "abnormal",
      pallor: true,
      voiceChange: true,
      voiceChangeAge: 11,
      pubarche: false,
    });
  });

  it("omits child vitals for adults and clears blank registration remarks on update", () => {
    expect(
      toPatientUpdateInput({ ...baseValues, registrationRemarks: "   " }, 9, {
        pediatric: false,
      }),
    ).toEqual({
      id: 9,
      name: "Somchai",
      identificationNumber: "AB123",
      contactNo: "0812345678",
      gender: "male",
      drugAllergy: "None",
      dateOfBirth: "2015-06-01",
      hasPoorCard: false,
      hasBS2Card: true,
      hasSabaiCard: false,
      registrationRemarks: null,
    });
  });

  it("omits a blank identification number on update", () => {
    expect(
      toPatientUpdateInput({ ...baseValues, identificationNumber: "   " }, 9, {
        pediatric: false,
      }),
    ).not.toHaveProperty("identificationNumber");
  });

  it("limits puberty payload to the patient's gender", () => {
    expect(toPubertyPayload(baseValues)).toEqual({
      voiceChange: true,
      voiceChangeAge: 11,
      pubarche: false,
    });
    expect(
      toPubertyPayload({
        ...baseValues,
        gender: "female",
        menarche: true,
        menarcheAge: "12",
        thelarche: false,
      }),
    ).toEqual({
      menarche: true,
      menarcheAge: 12,
      thelarche: false,
    });
  });

  it("prefills the registration form from getById screening fields", () => {
    expect(
      toPatientRegistrationFormValues({
        name: "Child",
        identificationNumber: null,
        contactNo: "01",
        gender: "female",
        drugAllergy: "NKDA",
        dateOfBirth: "2016-01-02",
        hasPoorCard: false,
        hasBS2Card: false,
        hasSabaiCard: false,
        registrationRemarks: "note",
        scoliosis: "normal",
        pallor: false,
        menarche: true,
        menarcheAge: 11,
        thelarche: null,
      }),
    ).toMatchObject({
      identificationNumber: "",
      registrationRemarks: "note",
      scoliosis: "normal",
      pallor: false,
      menarche: true,
      menarcheAge: "11",
      thelarche: null,
      voiceChange: null,
    });
  });
});
