from pydantic import BaseModel, Field, ConfigDict
from typing import Literal, Optional
from uuid import UUID

class PropertyCreate(BaseModel):
    location_id: UUID
    category_id: UUID
    title: str = Field(min_length=5, max_length=180)
    description: str = Field(min_length=20, max_length=10000)
    monthly_rent: float = Field(gt=0)
    deposit_amount: Optional[float] = Field(default=None, ge=0)
    bedrooms: int = Field(default=0, ge=0, le=30)
    bathrooms: int = Field(default=1, ge=0, le=30)
    address_description: Optional[str] = None
    house_number: Optional[str] = Field(default=None, max_length=300)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)

class LocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    furnished: bool = False
    parking_available: bool = False

class InquiryCreate(BaseModel):
    property_id: UUID
    tenant_name: str = Field(min_length=2, max_length=150)
    tenant_phone: str = Field(min_length=7, max_length=20)
    message: Optional[str] = Field(default=None, max_length=2000)

class InquiryStatusUpdate(BaseModel):
    status: str

class RentalConfirmation(BaseModel):
    rental_amount: float = Field(gt=0)
    landlord_confirmed: bool = True

class CommissionCreate(BaseModel):
    inquiry_id: UUID
    rental_amount: float = Field(gt=0)
    agreed_rate: float = Field(gt=0, le=100)

class PaymentInitiate(BaseModel):
    package_id: UUID
    property_id: UUID
    phone_number: str = Field(min_length=10, max_length=15)

class PropertyOut(BaseModel):
    model_config = ConfigDict(extra="allow")

class PropertyUpdate(BaseModel):
    address_description: Optional[str] = Field(default=None, max_length=300)
    house_number: Optional[str] = Field(default=None, max_length=300)
    location_id: Optional[UUID] = None
    category_id: Optional[UUID] = None
    title: Optional[str] = Field(default=None, min_length=5, max_length=180)
    description: Optional[str] = Field(default=None, min_length=20, max_length=10000)
    monthly_rent: Optional[float] = Field(default=None, gt=0)
    deposit_amount: Optional[float] = Field(default=None, ge=0)
    bedrooms: Optional[int] = Field(default=None, ge=0, le=30)
    bathrooms: Optional[int] = Field(default=None, ge=0, le=30)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)

class AvailabilityUpdate(BaseModel):
    status: Literal["published", "occupied"]
