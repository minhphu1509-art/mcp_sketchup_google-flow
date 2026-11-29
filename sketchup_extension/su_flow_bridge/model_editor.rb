# frozen_string_literal: true

module SuFlowBridge
  module ModelEditor
    INCH_TO_METER = 0.0254
    METER_TO_INCH = 1.0 / INCH_TO_METER

    module_function

    def list_entities(params = {})
      model = active_model!
      limit = (params['limit'] || 100).to_i.clamp(1, 500)
      items = []

      model.active_entities.each do |ent|
        break if items.length >= limit
        next unless ent.is_a?(Sketchup::Group) || ent.is_a?(Sketchup::ComponentInstance)

        items << serialize_entity(ent)
      end

      {
        modelName: SceneInspector.model_title(model),
        totalTopLevel: model.active_entities.grep(Sketchup::Group).length +
                       model.active_entities.grep(Sketchup::ComponentInstance).length,
        entities: items
      }
    end

    def modify_entity(params)
      model = active_model!
      entity = find_entity!(model, params['entity_id'], params['entity_name'])
      action = params['action'].to_s.strip
      raise ArgumentError, 'action is required' if action.empty?

      model.start_operation("AI Edit: #{action}", true)
      begin
        case action
        when 'translate'
          dx = (params['dx'] || 0).to_f * METER_TO_INCH
          dy = (params['dy'] || 0).to_f * METER_TO_INCH
          dz = (params['dz'] || 0).to_f * METER_TO_INCH
          tr = Geom::Transformation.translation(Geom::Vector3d.new(dx, dy, dz))
          entity.transform!(tr)

        when 'scale'
          bounds = entity.bounds
          origin = bounds.center
          sx = (params['sx'] || 1.0).to_f
          sy = (params['sy'] || 1.0).to_f
          sz = (params['sz'] || 1.0).to_f

          if params['target_width'] && bounds.width > 0
            sx = (params['target_width'].to_f * METER_TO_INCH) / bounds.width
          end
          if params['target_depth'] && bounds.depth > 0
            sy = (params['target_depth'].to_f * METER_TO_INCH) / bounds.depth
          end
          if params['target_height'] && bounds.height > 0
            sz = (params['target_height'].to_f * METER_TO_INCH) / bounds.height
          end

          tr = Geom::Transformation.scaling(origin, sx, sy, sz)
          entity.transform!(tr)

        when 'rotate'
          origin = entity.bounds.center
          axis_name = (params['axis'] || 'z').to_s.downcase
          axis =
            case axis_name
            when 'x' then Geom::Vector3d.new(1, 0, 0)
            when 'y' then Geom::Vector3d.new(0, 1, 0)
            else Geom::Vector3d.new(0, 0, 1)
            end
          angle_rad = (params['angle_deg'] || 0).to_f * Math::PI / 180.0
          tr = Geom::Transformation.rotation(origin, axis, angle_rad)
          entity.transform!(tr)

        when 'duplicate'
          count = (params['count'] || 1).to_i.clamp(1, 50)
          dx = (params['dx'] || 0).to_f * METER_TO_INCH
          dy = (params['dy'] || 0).to_f * METER_TO_INCH
          dz = (params['dz'] || 0).to_f * METER_TO_INCH
          created_ids = []

          count.times do |idx|
            step = idx + 1
            tr = Geom::Transformation.translation(
              Geom::Vector3d.new(dx * step, dy * step, dz * step)
            )
            copy =
              if entity.is_a?(Sketchup::Group)
                model.active_entities.add_instance(entity.definition, entity.transformation)
              else
                model.active_entities.add_instance(entity.definition, entity.transformation)
              end
            copy.transform!(tr)
            copy.name = "#{entity.name}_copy_#{step}" unless entity.name.to_s.empty?
            created_ids << copy.entityID
          end
          model.commit_operation
          model.active_view.refresh
          return { ok: true, action: action, createdIds: created_ids }

        when 'set_material'
          mat = resolve_or_create_material(model, params['material_name'], params['color_hex'])
          entity.material = mat
          if entity.respond_to?(:definition)
            entity.definition.entities.grep(Sketchup::Face).each { |f| f.material = mat }
          end

        when 'set_visibility'
          visible = params.key?('visible') ? !!params['visible'] : true
          entity.visible = visible

        when 'delete'
          entity.erase!
          model.commit_operation
          model.active_view.refresh
          return { ok: true, action: 'delete', deleted: true }

        else
          raise ArgumentError, "Unsupported modify_entity action: #{action}"
        end

        model.commit_operation
        model.active_view.refresh
        { ok: true, action: action, entity: serialize_entity(entity) }
      rescue StandardError
        model.abort_operation
        raise
      end
    end

    def create_massing(params)
      model = active_model!
      kind = (params['kind'] || 'box').to_s.downcase
      name = params['name'].to_s.strip
      name = "AI_Massing_#{Time.now.to_i}" if name.empty?

      ox = (params['x'] || 0).to_f * METER_TO_INCH
      oy = (params['y'] || 0).to_f * METER_TO_INCH
      oz = (params['z'] || 0).to_f * METER_TO_INCH

      model.start_operation("AI Create: #{name}", true)
      begin
        group = model.active_entities.add_group
        group.name = name
        ents = group.entities

        case kind
        when 'box'
          w = (params['width'] || 3.0).to_f * METER_TO_INCH
          d = (params['depth'] || 3.0).to_f * METER_TO_INCH
          h = (params['height'] || 3.0).to_f * METER_TO_INCH
          pts = [
            Geom::Point3d.new(ox, oy, oz),
            Geom::Point3d.new(ox + w, oy, oz),
            Geom::Point3d.new(ox + w, oy + d, oz),
            Geom::Point3d.new(ox, oy + d, oz)
          ]
          face = ents.add_face(pts)
          face.reverse! if face.normal.z < 0
          face.pushpull(h)

        when 'cylinder'
          radius = (params['radius'] || 0.4).to_f * METER_TO_INCH
          h = (params['height'] || 3.0).to_f * METER_TO_INCH
          segments = (params['segments'] || 24).to_i.clamp(8, 72)
          edges = ents.add_circle(Geom::Point3d.new(ox, oy, oz), Geom::Vector3d.new(0, 0, 1), radius, segments)
          face = ents.add_face(edges)
          face.reverse! if face.normal.z < 0
          face.pushpull(h)

        when 'extrude_polygon'
          raw_pts = params['points']
          raise ArgumentError, 'points array (>= 3 [x, y] pairs in meters) is required' unless raw_pts.is_a?(Array) && raw_pts.length >= 3

          h = (params['height'] || 3.0).to_f * METER_TO_INCH
          pts = raw_pts.map do |p|
            Geom::Point3d.new(p[0].to_f * METER_TO_INCH + ox, p[1].to_f * METER_TO_INCH + oy, oz)
          end
          face = ents.add_face(pts)
          face.reverse! if face.normal.z < 0
          face.pushpull(h)

        else
          raise ArgumentError, "Unsupported massing kind: #{kind}"
        end

        if params['material_name'] || params['color_hex']
          mat = resolve_or_create_material(model, params['material_name'], params['color_hex'])
          group.material = mat
          ents.grep(Sketchup::Face).each { |f| f.material = mat }
        end

        model.commit_operation
        model.active_view.refresh
        { ok: true, entity: serialize_entity(group) }
      rescue StandardError
        model.abort_operation
        raise
      end
    end

    def execute_ruby(params)
      model = active_model!
      code = params['code'].to_s
      raise ArgumentError, 'Ruby code is required' if code.strip.empty?

      op_name = params['operation_name'].to_s.strip
      op_name = 'AI Prompt 3D Edit' if op_name.empty?

      model.start_operation(op_name, true)
      begin
        ctx = Object.new
        ctx.define_singleton_method(:model) { model }
        ctx.define_singleton_method(:entities) { model.active_entities }
        ctx.define_singleton_method(:selection) { model.selection }
        ctx.define_singleton_method(:m) { |val| val.to_f * METER_TO_INCH }

        result = ctx.instance_eval(code)
        model.commit_operation
        model.active_view.refresh
        { ok: true, operationName: op_name, result: result.is_a?(Hash) || result.is_a?(Array) ? result : result.to_s }
      rescue StandardError => e
        model.abort_operation
        raise e
      end
    end

    def undo_last_edit
      active_model!
      undone = Sketchup.undo
      Sketchup.active_model.active_view.refresh
      { ok: true, undone: !!undone }
    end

    def active_model!
      model = Sketchup.active_model
      raise 'No active SketchUp model open' unless model

      model
    end

    def find_entity!(model, entity_id, entity_name)
      if entity_id
        target = model.find_entity_by_id(entity_id.to_i)
        return target if target
      end

      if entity_name && !entity_name.to_s.strip.empty?
        name_str = entity_name.to_s.strip
        found = model.active_entities.find do |ent|
          (ent.respond_to?(:name) && ent.name == name_str) ||
            (ent.respond_to?(:definition) && ent.definition.name == name_str)
        end
        return found if found
      end

      raise ArgumentError, "Entity not found (id=#{entity_id.inspect}, name=#{entity_name.inspect})"
    end

    def resolve_or_create_material(model, material_name, color_hex)
      name = material_name.to_s.strip
      name = "AI_Mat_#{color_hex.to_s.delete('#')}" if name.empty? && color_hex
      raise ArgumentError, 'material_name or color_hex is required' if name.empty?

      mat = model.materials[name] || model.materials.add(name)
      if color_hex && color_hex.to_s =~ /^#?([0-9a-fA-F]{6})$/
        hex = Regexp.last_match(1)
        r = hex[0..1].to_i(16)
        g = hex[2..3].to_i(16)
        b = hex[4..5].to_i(16)
        mat.color = Sketchup::Color.new(r, g, b)
      end
      mat
    end

    def serialize_entity(ent)
      bb = ent.bounds
      {
        entityId: ent.entityID,
        type: ent.typename,
        name: ent.respond_to?(:name) ? ent.name : '',
        definitionName: ent.respond_to?(:definition) ? ent.definition.name : nil,
        material: ent.material ? ent.material.display_name : nil,
        visible: ent.visible?,
        boundsMeters: {
          min: [
            (bb.min.x.to_f * INCH_TO_METER).round(3),
            (bb.min.y.to_f * INCH_TO_METER).round(3),
            (bb.min.z.to_f * INCH_TO_METER).round(3)
          ],
          max: [
            (bb.max.x.to_f * INCH_TO_METER).round(3),
            (bb.max.y.to_f * INCH_TO_METER).round(3),
            (bb.max.z.to_f * INCH_TO_METER).round(3)
          ],
          width: (bb.width.to_f * INCH_TO_METER).round(3),
          depth: (bb.depth.to_f * INCH_TO_METER).round(3),
          height: (bb.height.to_f * INCH_TO_METER).round(3)
        }
      }
    end
  end
end
