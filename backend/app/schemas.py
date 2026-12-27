from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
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
    address_description: Optional[str] = Field(default=None, max_length=1000)
    furnished: bool = False
    parking_available: bool = False
    contact_name: Optional[str] = None
    contact_phone: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)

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
