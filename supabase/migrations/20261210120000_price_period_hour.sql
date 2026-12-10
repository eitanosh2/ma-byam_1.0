-- Two more things a price can cover: an hour and half an hour.
alter type price_period_enum add value if not exists 'per_hour';
alter type price_period_enum add value if not exists 'per_half_hour';
